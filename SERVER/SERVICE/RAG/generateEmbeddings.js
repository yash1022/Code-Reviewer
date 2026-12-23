import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
const EMBEDDING_DIMENSION = 768;
const EMBEDDING_BATCH_SIZE = 100;
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY });

export const generateEmbeddings = async (documents, taskType = "RETRIEVAL_DOCUMENT") => {
    if (!Array.isArray(documents)) {
        throw new TypeError("DOCUMENTS MUST BE AN ARRAY");
    }

    if (typeof taskType !== "string" || taskType.trim() === "") {
        throw new TypeError("TASK TYPE MUST BE A NON-EMPTY STRING");
    }

    const embeddings = [];

    for (let start = 0; start < documents.length; start += EMBEDDING_BATCH_SIZE) {
        const batch = documents.slice(start, start + EMBEDDING_BATCH_SIZE);
        const response = await ai.models.embedContent({
            model: EMBEDDING_MODEL,
            contents: batch.map((document) => document.pageContent),
            config: {
                taskType,
                outputDimensionality: EMBEDDING_DIMENSION,
            },
        });

        const batchEmbeddings = response.embeddings ?? [];
        if (batchEmbeddings.length !== batch.length) {
            throw new Error("GEMINI RETURNED AN INVALID EMBEDDING COUNT");
        }

        for (const embedding of batchEmbeddings) {
            if (!Array.isArray(embedding.values) || embedding.values.length !== EMBEDDING_DIMENSION) {
                throw new Error("GEMINI RETURNED AN INVALID EMBEDDING VECTOR");
            }

            embeddings.push(embedding.values);
        }
    }

    return embeddings;
};
