import { qdrant } from "../../DB/connectQdrant.js";
import { generateEmbeddings } from "./generateEmbeddings.js";

const COLLECTION_NAME = process.env.QDRANT_COLLECTION || "code_chunks";
const DEFAULT_TOP_K = 5;

export const retrieveRelevantChunks = async (code, owner, repoName, topK = DEFAULT_TOP_K) => {
    if (typeof code !== "string" || code.trim() === "") {
        throw new TypeError("CODE MUST BE A NON-EMPTY STRING");
    }

    if (typeof owner !== "string" || owner.trim() === "") {
        throw new TypeError("REPOSITORY OWNER MUST BE A NON-EMPTY STRING");
    }

    if (typeof repoName !== "string" || repoName.trim() === "") {
        throw new TypeError("REPOSITORY NAME MUST BE A NON-EMPTY STRING");
    }

    if (!Number.isInteger(topK) || topK < 1) {
        throw new TypeError("TOP K MUST BE A POSITIVE INTEGER");
    }

    const [queryVector] = await generateEmbeddings(
        [{ pageContent: code }],
        "RETRIEVAL_QUERY"
    );

    const response = await qdrant.query(COLLECTION_NAME, {
        query: queryVector,
        limit: topK,
        with_payload: true,
        filter: {
            must: [
                {
                    key: "metadata.owner",
                    match: { value: owner },
                },
                {
                    key: "metadata.repo",
                    match: { value: repoName },
                },
            ],
        },
    });


    console.log(`Retrieved ${response.result?.length ?? 0} relevant chunks for owner: ${owner}, repo: ${repoName}`);

    return (response.result ?? [])
        .map((point) => ({
            chunk: point.payload?.chunk,
            metadata: point.payload?.metadata ?? {},
            score: point.score,
        }))
        .filter((result) => typeof result.chunk === "string" && result.chunk.trim() !== "");
};
