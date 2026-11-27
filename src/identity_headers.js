const { serializeDictionary } = require("structured-headers");

module.exports =
function identityHeaders(enabledFormats) {
  return (req, res, next) => {
    if (!req.isAuthenticated()) {
      next();
      return;
    }

    for (const format of enabledFormats) {
      const headers = formats[format](req.session.passport.user);

      for (const [name, value] of Object.entries(headers)) {
        if (value !== undefined && value !== null) {
          res.setHeader(name, value);
        }
      }
    }

    next();
  };
}

const formats = {
  oauth2Proxy: oauth2Proxy,
  authelia: authelia,
  confusedStack: confusedStack
};

function oauth2Proxy(userInfo) {
  // Oauth2-Proxy supports multiple header formats, for now lets just support them all
  return {
    // pass_user_headers / pass_basic_auth Option
    "X-Forwarded-User": userInfo.name,
    "X-Forwarded-Email": userInfo.email,
    "X-Forwarded-Preferred-Username": userInfo.name,
    // set_xauthrequest Option
    "X-Auth-Request-User": userInfo.name,
    "X-Auth-Request-Groups": null,
    "X-Auth-Request-Email": userInfo.email,
    "X-Auth-Request-Preferred-Username": userInfo.name,
  };
}

function authelia(userInfo) {
  return {
    "Remote-User": userInfo.name,
    "Remote-Groups": null, // We don't currently collect group info
    "Remote-Name": userInfo.name,
    "Remote-Email": userInfo.email
  };
}

function confusedStack(userInfo) {
  return {
    // TODO Serialize all 'userInfo' claims in an RFC9651 compliant structure
    "X-User-Info": serializeDictionary(userInfo)
  };
}
