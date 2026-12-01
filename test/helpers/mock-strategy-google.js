const passport = require("passport");

module.exports =
class MockStrategyGoogle extends passport.Strategy {
  constructor(opts, verify) {
    super();
    this.name = "google";
    this.verify = verify;
    this.profile = opts.profile ?? {
      id: "123456",
      displayName: "Jane Doe",
      name: { familyName: "Doe", givenName: "Jane" },
      emails: [ { value: "jane.doe@example.com" } ]
    };
    this.authenticationResult = opts.authenticationResult ?? "success";
  }

  authenticate(req) {
    if (req.path === "/login") {
      return this.redirect("/callback?result=success");
    }

    switch(this.authenticationResult) {
      case "success":
        const issuer = "https://accounts.google.com";

        this.verify(issuer, this.profile, (err, user, info) => {
          if (err) {
            return this.error(err);
          }
          if (!user) {
            return this.fail(info);
          }
          return this.success(user, info);
        });
        break;
      case "denied":
        return this.fail("Authentication denied", 401);
      case "error":
        return this.error(
          new Error("Simulated Google authentication error")
        );
      default:
        return this.fail("Unknown authentication result", 400);
    }
  }
}
