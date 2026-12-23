import { codeReviewService } from "../SERVICE/gemini.Service.js";
import { retrieveRelevantChunks } from "../SERVICE/RAG/retrieveCode.Service.js";
import Review from "../MODEL/review.Model.js";
import { AppError } from "../UTILS/appError.Utils.js";


export const generateReview = async (req, res) => {
    
        const {base64EncodedCode,sha,filePath,repoName,repoOwner} = req.body;
        const userId = req.user?._id;

        if(!base64EncodedCode || !sha || !filePath || !repoName || !repoOwner)
        {
            throw new AppError("MISSING REQUIRED FIELDS",400);
        }

        const existingReview = await Review.findOne({
            
            user: userId,
            repository: repoName,
            filePath: filePath,
            
        })

        if(existingReview)
        {
            if(sha === existingReview.fileSha)
            {
                console.log("SAME FILE SHA FOUND");
                return res.status(200).json({review: existingReview.review, message:"REVIEW ALREADY EXISTS"});
            }
        }


        const decodedCode = Buffer.from(base64EncodedCode, "base64").toString("utf8");
        if (!decodedCode.trim()) {
            throw new AppError("CODE CONTENT MUST NOT BE EMPTY", 400);
        }

        const topK = Number.parseInt(process.env.RAG_TOP_K || "5", 10);
        const relevantChunks = await retrieveRelevantChunks(decodedCode, repoOwner, repoName, topK);
        const review = await codeReviewService(base64EncodedCode, relevantChunks);

        if(existingReview)
        {
            existingReview.review = review;
            existingReview.fileSha = sha;
            await existingReview.save();
        }
        else
        {
            const newReview = new Review({
                user: userId,
                repository: repoName,
                filePath: filePath,
                fileSha: sha,
                review: review
            })

            await newReview.save();
        }

        return res.status(200).json({review, message:"REVIEW GENERATED SUCCESSFULLY"});

    
   
    
}