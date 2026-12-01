const path = require("node:path");
const { performance } = require("node:perf_hooks");
const express = require("express");
const { Passport } = require("passport");
const session = require("express-session");
const SessionFileStore = require("session-file-store")(session);
const GoogleStrategy = require("passport-google-oidc");
const userInfo = require("./user_info.js");
const identityHeaders = require("./identity_headers.js");

module.exports =
class Server {
  constructor(application, opts = {}) {
    this.application = application;
    this.config = this.application.config;

    this.app = express();
    this.passport = opts.passport ?? new Passport();
    this.strategy = opts.strategy ?? null;
    this.sessionFileStore = new SessionFileStore({
      path: path.join(this.config.get("RESOURCE_PATH"), "sessions"),
      ttl: this.config.get("SESSION_FILE_STORE_TTL")
    });

    this.server;
  }

  async init() {
    // == Configure request logging middleware
    this.app.use((req, res, next) => {
      const start = performance.now();
      const date = new Date();

      res.once("finish", () => {
        // Since unlock KoaJS we can't just run this after `next` we have to listen to finish events
        console.log(`HTTP> ${req.ip} - '${req.session?.passport?.user?.email ?? "ANONYMOUS"}' [${date.toISOString()}] "${req.method} ${req.protocol}://${req.host}${req.url}" ${res.statusCode} - ${Number.parseFloat(performance.now() - start).toFixed(2)}ms`);
      });
      next();
    });

    // == Configure Passport
    this.passport.serializeUser((user, cb) => {
      process.nextTick(() => {
        // Allows the user object to be available via req.session.passport.user
        cb(null, user);
      });
    });

    this.passport.deserializeUser((user, cb) => {
      process.nextTick(() => {
        return cb(null, user);
      });
    });

    this.app.use(
      session({
        secret: this.config.get("SESSION_SECRET"),
        resave: false,
        saveUninitialized: false,
        store: this.sessionFileStore
      })
    );

    this.app.use(this.passport.authenticate("session"));

    const usableStrategy = this.strategy ?? new GoogleStrategy({
      clientID: this.config.get("GOOGLE_CLIENT_ID"),
      clientSecret: this.config.get("GOOGLE_CLIENT_SECRET"),
      callbackURL: "/callback",
      scope: ["profile", "email", "openid"]
    },
    (issuer, profile, cb) => {
      const usrObj = userInfo(profile, issuer);
      return cb(null, usrObj);
    });

    this.passport.use("google", usableStrategy);

    // == Configure Express Endpoints

    // === HAProxy Login Check
    // == Inject Identity response headers
    this.app.use("/check", identityHeaders(this.config.get("AUTH_IDENTITY_HEADERS").split(",")));

    // == Handle the request itself
    this.app.head("/check", (req, res) => {
      console.log(`/check: X-Original-URL: ${req.headers["x-original-url"]}`);
      if (req.isAuthenticated()) {
        return res.sendStatus(200); // TODO testing needed
      } else {
        const original = req.get("X-Original-URL");

        // Here we will just validate the URL itself, later we will check if it's allowed
        let returnTo;
        try {
          returnTo = new URL(original);
        } catch(err) {
          // URL Constructor throws if it's an invalid URL
          return res.status(400).json({
            error: "invalid_original_url",
            message: `X-Original-URL must contain a valid url. '${err.toString()}'`
          });
        }

        const login = new URL(`${this.config.get("AUTH_SERVICE_URL")}/login`);
        login.searchParams.set("returnTo", returnTo.href);
        res.redirect(302, login.href);
      }
    });

    // === Initiate Login Procedure
    this.app.get("/login", (req, res, next) => {
      const returnTo = req.query.returnTo;
      if (typeof returnTo === "string") {
        // Here we only handle URL validity, not allow-ability
        try {
          const returnToURL = new URL(returnTo);
          req.session.returnTo = returnToURL.href;
        } catch(err) {
          // URL Constructor throws if it's an invalid URL
          return res.status(400).json({
            error: "invalid_original_url",
            message: `X-Original-URL must contain a valid url. '${err.toString()}'`
          });
        }
      }

      // Persist 'returnTo' before redirect
      req.session.save((err) => {
        if (err) return next(err);
        this.passport.authenticate("google")(req, res, next);
      });
    });

    // === Handle login procedure response
    this.app.get(
      "/callback",
      this.passport.authenticate("google", { keepSessionInfo: true }),
      // TODO ^^ Passport removed keepSessionInfo for security reasons, a manual implementation here
      // could fix the security vuln while keeping the `returnTo` value we care about
      (req, res, next) => {
      if (req.isAuthenticated()) {
        const user = req.session.passport.user; // TODO do we maintain service access?
        const returnTo = req.session.returnTo; // We validate the URL before inserting into the session, this is valid
        console.log(`/callback: Return To: '${returnTo}'; User: '${user.email}'`);

        delete req.session.returnTo;

        req.session.save((err) => {
          if (err) return next(err);

          if (returnTo) {
            // ^^ TODO Do we validate where we return to? Otherwise we get an OpenRedirect Vuln
            res.redirect(returnTo);
          } else {
            res.redirect(this.config.get("DEFAULT_REDIRECT_URL"));
          }
        });
      } else {
        // Redirect failed logins to an HTML based page
        res.redirect("/login/failed");
      }
    });

    // === Handle User Facing Pages
    this.app.get("/login/failed", async (req, res, next) => {
      res.set("Cache-Control", "no-store");

      res.status(200).type("html").sendFile("./static/login.failed.html");
    });

    // === Handle clearing all current logins
    this.app.get("/clear", async (req, res, next) => {
      await this.sessionFileStore.clear();
      res.sendStatus(200);
    });
  }

  async start() {
    this.server = this.app.listen(this.config.get("PORT"), () => {
      console.log("Server starting...");
    });
  }

  async stop() {
    this.server.close(() => {
      console.log("HTTP Server Closed");
    });
  }
}
