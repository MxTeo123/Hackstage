import axios from "axios";
const client = axios.create({
  baseURL: "/api/v1/",
  timeout: 10000,
  withCredentials: true,
  headers: { "X-Crew": "1" },
});
export const getSession = () => client.get("me").then((r) => r.data);
export const purchase = (order) =>
  client.post("orders", order).then((r) => r.data);
