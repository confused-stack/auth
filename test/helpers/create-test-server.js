const tmp = require("tmp");
const Server = require("../../src/server.js");
const Config = require("../../src/config.js");
const userInfo = require("../../src/user_info.js");
const MockStrategyGoogle = require("./mock-strategy-google.js");

module.exports =
async function createTestServer(opts = {}) {
  tmp.setGracefulCleanup();
  const tmpDir = tmp.dirSync({ unsafeCleanup: true });
  
  const app = {
    resourcePath: tmpDir.name
  };

  app.config = new Config(app);

  const strategy = new MockStrategyGoogle(opts, (issuer, profile, cb) => {
    const usrObj = userInfo(profile, issuer);
    return cb(null, usrObj);
  });

  app.server = new Server(app, { strategy: strategy });

  app.config.init();
  await app.server.init();
  return app;
}
