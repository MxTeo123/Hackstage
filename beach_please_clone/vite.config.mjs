import { networkInterfaces } from "node:os";
const lan = networkInterfaces().en0?.find((i) => i.family === "IPv4")?.address;
export default {
  publicDir: "static",
  define: { __LAN__: JSON.stringify(lan || "") },
};
