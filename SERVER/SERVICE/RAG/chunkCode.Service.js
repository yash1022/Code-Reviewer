import crypto from "node:crypto";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { qdrant } from "../../DB/connectQdrant.js";
import { generateEmbeddings } from "./generateEmbeddings.js";

const COLLECTION_NAME = process.env.QDRANT_COLLECTION || "code_chunks";
const EMBEDDING_DIMENSION = 768;

export const chunkCode = async (code, metadata) => {
    if (typeof code !== "string") {
        throw new TypeError("CODE MUST BE A STRING");
    }

    const splitter = RecursiveCharacterTextSplitter.fromLanguage("js", {
        chunkSize: 1000,
        chunkOverlap: 150,
    });

    return splitter.createDocuments([code], [metadata ?? {}]);
};

const createPointId = (document) => {
    const hash = crypto
        .createHash("sha256")
        .update(JSON.stringify({
            content: document.pageContent,
            metadata: document.metadata,
        }))
        .digest("hex")
        .slice(0, 32);

    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20)}`;
};

const ensureCollection = async () => {
    const response = await qdrant.getCollections();
    const collectionExists = response.collections?.some(
        (collection) => collection.name === COLLECTION_NAME
    );

    if (!collectionExists) {
        await qdrant.createCollection(COLLECTION_NAME, {
            vectors: {
                size: EMBEDDING_DIMENSION,
                distance: "Cosine",
            },
        });
    }
};

export const storeChunksInQdrant = async (documents) => {
    if (!Array.isArray(documents)) {
        throw new TypeError("DOCUMENTS MUST BE AN ARRAY");
    }

    if (documents.length === 0) {
        return { storedChunks: 0 };
    }

    await ensureCollection();

    const embeddings = await generateEmbeddings(documents);

    await qdrant.upsert(COLLECTION_NAME, {
        wait: true,
        points: documents.map((document, index) => ({
            id: createPointId(document),
            vector: embeddings[index],
            payload: {
                chunk: document.pageContent,
                metadata: document.metadata,
            },
        })),
    });

    return { storedChunks: documents.length };
};