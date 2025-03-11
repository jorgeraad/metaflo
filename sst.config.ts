/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "metaflo",
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: ["production"].includes(input?.stage),
      home: "aws",
    };
  },
  async run() {
    // Create Auth component
    const auth = new sst.aws.Auth("MetafloAuth", {
      issuer: "packages/auth/index.handler",
    });

    // Create Next.js app and link it to Auth
    new sst.aws.Nextjs("MetafloClient", {
      path: "packages/client",
      link: [auth],
    });
  },
});
