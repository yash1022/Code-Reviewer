import axios from "axios";
import Repository from "../../MODEL/repository.js";
import { chunkCode, storeChunksInQdrant } from "./chunkCode.Service.js";

const invalidExtensions = [
    ".gitignore",
    ".md",
    ".json",
    ".yml",
    ".yaml",
    ".lock",
    ".txt",
    ".gitkeep",
    ".editorconfig",
    ".gitattributes",
    ".dockerignore",
    ".env",
    ".npmignore",
    ".prettierignore",
    ".stylelintignore",
    ".eslintignore",
];

export const indexRepo = async(data, owner, repo, userId, accessToken)=>{
    const fullName = `${owner}/${repo}`;
    const currentSha = data?.sha;
    const existingRepository = await Repository.findOne({
        userId,
        githubRepoId: fullName,
    });

    if(currentSha && existingRepository?.indexedCommitSha === currentSha)
    {
        return {
            repository: existingRepository,
            eligibleFiles: [],
            skipped: true,
        };
    }

    const tree = Array.isArray(data?.tree) ? data.tree : [];
    const eligibleFiles = tree.filter((entry) => {
        if(entry?.type !== "blob" || typeof entry.path !== "string")
        {
            return false;
        }

        const fileName = entry.path.split("/").pop().toLowerCase();
        const isEnvFile = fileName === ".env" || fileName.startsWith(".env.");
        const hasInvalidExtension = invalidExtensions.some((extension) =>
            fileName.endsWith(extension)
        );

        return !isEnvFile && !hasInvalidExtension;
    });

    const documents = [];

    for (const file of eligibleFiles) {
        const result = await axios.get(
            `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${file.path}`,
            {
                headers: {
                    ...(accessToken
                        ? { Authorization: `Bearer ${accessToken}` }
                        : {}),
                    Accept: "application/vnd.github+json",
                },
                params: {
                    ref: currentSha,
                },
            }
        );

        if (result.data?.type !== "file" || typeof result.data.content !== "string") {
            throw new Error(`GITHUB FILE CONTENT NOT FOUND: ${file.path}`);
        }

        const code = Buffer.from(result.data.content, "base64").toString("utf8");

        const fileDocuments = await chunkCode(code, {
            owner,
            repo,
            path: file.path,
            sha: file.sha,
            commitSha: currentSha,
        });

        documents.push(...fileDocuments);
    }

    await storeChunksInQdrant(documents);

    const repository = await Repository.findOneAndUpdate(
        {
            userId,
            githubRepoId: fullName,
        },
        {
            $set: {
                owner,
                name: repo,
                fullName,
                defaultBranch: "main",
                indexingStatus: "completed",
                indexedCommitSha: data?.sha || null,
                totalEligibleFiles: eligibleFiles.length,
                processedFiles: eligibleFiles.length,
                lastIndexedAt: new Date(),
                indexingError: null,
            },
            $setOnInsert: {
                userId,
                githubRepoId: fullName,
            },
        },
        {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
        }
    );

    return {
        repository,
        eligibleFiles,
    };
};
