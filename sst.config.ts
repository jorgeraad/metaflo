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
    // const auth = new sst.aws.Auth("MetafloAuth", {
    //   issuer: "packages/auth/index.handler",
    //   domain: "auth.metafloai.com",
    // });

    // Create Server component
    const vpc = new sst.aws.Vpc("MetafloVpc");
    const cluster = new sst.aws.Cluster("MetafloCluster", { vpc });

    const server = new sst.aws.Service("MetafloServer", {
      cluster,
      loadBalancer: {
        ports: [{ listen: "80/http" }],
      },
      dev: {
        command: "cd packages/server && npm run dev",
      },
      // link: [auth],
    });

    // Create Next.js app and link it to Auth
    new sst.aws.Nextjs("MetafloClient", {
      path: "packages/client",
      // link: [auth, server],
      link: [server],
    });
  },
});
