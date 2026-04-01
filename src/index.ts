import { createServer } from "./server.ts";

const app = createServer();

app.listen({ port: 4000, host: "0.0.0.0" }, (err, address) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  console.log(`Server listening at ${address}`);
});
