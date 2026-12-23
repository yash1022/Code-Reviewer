import { QdrantClient } from "@qdrant/js-client-rest";

export const qdrant = new QdrantClient({
  url: "http://localhost:6333",
  apiKey: process.env.QDRANT__SERVICE__API_KEY,
});

export const connectQdrant = async () => {
  try {
    await qdrant.api().healthz({});
    console.log("QDRANT CONNECTED SUCCESSFULLY");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`QDRANT CONNECTION FAILED: ${message}`);
  }
};
