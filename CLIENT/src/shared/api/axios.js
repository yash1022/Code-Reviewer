import axios from "axios";

const apiClient = axios.create({
  baseURL: "https://code-reviewer.duckdns.org/api",
  withCredentials: true,
});

export default apiClient;
