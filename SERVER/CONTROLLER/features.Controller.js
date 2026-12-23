import User from "../MODEL/User.js";
import Review from "../MODEL/review.Model.js";
import axios from "axios";
import { AppError } from "../UTILS/appError.Utils.js"
import { redisClient } from "../DB/connectRedis.js";
import { indexRepo } from "../SERVICE/RAG/indexRepo.Service.js";

export const fetchGithubReposTest = async(req,res)=>{
    const userName = "yash1022";

    const user = await User.findOne({Name: userName});

    console.log("INSIDE TEST ROUTE");

    if(!user)
    {
        // return res.status(404).json({message:"USER NOT FOUND"});
         throw new AppError("USER NOT FOUND",404);
    }

    const accessToken = user.AccessToken;
    const page = 1;
    const limit = 5;

    
        const key = `githubReposTest:${username}:${page}`;

        const cachedData = await redisClient.HGETALL(key);

        if(cachedData.data && cachedData.pagination)
        {
            console.log("DATA FROM CACHE");
            const data = JSON.parse(cachedData.data);
          

            return res.status(200).json({data,message:"DATA FROM CACHE" });
        }
           

     const result = await axios.get(`https://api.github.com/users/${username}/repos`,{
            headers:{
                Authorization: `Bearer ${accessToken}`
            },
            params:{
                page: Number(page),
                per_page: Number(limit)
            }
        })

        const data = Array.isArray(result.data) ? result.data : [];
      

        if(data.length > 0)
            {

            await redisClient.HSET(key, {
            data: JSON.stringify(data)
        });

          await redisClient.EXPIRE(key, 3600);

            } 
      

        
        
        return res.status(200).json({data,message:"DATA FROM GITHUB API" });
}

export const fetchGithubRepos = async(req,res)=>{

    
    

        const userId = req.user._id;

        const user = await User.findById(userId);

        if(!user)
        {
            

           throw new AppError("USER NOT FOUND",404);
        }

        const accessToken = user.AccessToken;
        const username = user.Name;

       

        if(!accessToken){
            
            throw new AppError("GITHUB ACCESS TOKEN NOT FOUND. PLEASE SIGN IN AGAIN.",401);
        }

        const { page, limit } = req.query;

        if(!page || !limit)
        {
           throw new AppError("PAGE AND LIMIT ARE REQUIRED",400);
        }

        const key = `githubRepos:${username}:${page}`;

        const cachedData = await redisClient.HGETALL(key);

        if(cachedData.data && cachedData.pagination)
        {
            console.log("DATA FROM CACHE");
            const data = JSON.parse(cachedData.data);
            const paginationInfo = JSON.parse(cachedData.pagination);

            return res.status(200).json({data, pagination: paginationInfo,message:"DATA FROM CACHE" });
           
        }

        const result = await axios.get(`https://api.github.com/users/${username}/repos`,{
            headers:{
                Authorization: `Bearer ${accessToken}`
            },
            params:{
                page: Number(page),
                per_page: Number(limit)
            }
        })
        

        const paginationInfo = {
            totalRepos: result.data.length,
            currentPage: Number(page),
            hasNextPage: result.data.length === Number(limit),
            hasPrevPage: Number(page) > 1
        }

        const data = Array.isArray(result.data) ? result.data : [];
        const pagination = JSON.stringify(paginationInfo);

        if(data.length > 0)
            {

            await redisClient.HSET(key, {
            data: JSON.stringify(data),
            pagination
        });

          await redisClient.EXPIRE(key, 3600);

            } 
      

        
        
        return res.status(200).json({data, pagination: paginationInfo, message:"DATA FROM GITHUB API" });
  
}

const fetchGithubTree = async(owner, repo, accessToken) => {
    const result = await axios.get(
        `https://api.github.com/repos/${owner}/${repo}/git/trees/main?recursive=1`,
        {
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/vnd.github+json"
            }
        }
    );

    return result.data;
};

export const fetchGithubTrees = async(req,res)=>{


        const owner = req.params.owner;
        const repo  = req.params.repo;

        if(!owner || !repo)
        {
            throw new AppError("OWNER AND REPO ARE REQUIRED",400);
        }

        const result = await axios.get(`https://api.github.com/repos/${owner}/${repo}/git/trees/main?recursive=1`,{
            headers:{
                Authorization: `Bearer ${req.user.AccessToken}`,
                Accept: "application/vnd.github+json"
            }
        })
        
        return res.status(200).json(result.data);


        


}

export const prepareGithubRepo = async(req,res)=>{
        const owner = req.params.owner;
        const repo = req.params.repo;

        if(!owner || !repo)
        {
            throw new AppError("OWNER AND REPO ARE REQUIRED",400);
        }

        const tree = await fetchGithubTree(owner, repo, req.user.AccessToken);
        const result = await indexRepo(
            tree,
            owner,
            repo,
            req.user._id,
            req.user.AccessToken
        );

        return res.status(200).json({
            message: result.skipped
                ? "REPOSITORY ALREADY PREPARED FOR REVIEW"
                : "REPOSITORY PREPARED FOR REVIEW",
            ...result,
        });
}

export const fetchGithubPullRequests = async(req,res)=>{
    const owner = req.params.owner;
    const repo = req.params.repo;

    if(!owner || !repo)
    {
        throw new AppError("OWNER AND REPO ARE REQUIRED",400);
    }

    const user = await User.findById(req.user._id);

    if(!user)
    {
        throw new AppError("USER NOT FOUND",404);
    }

    if(!user.AccessToken)
    {
        throw new AppError("GITHUB ACCESS TOKEN NOT FOUND. PLEASE SIGN IN AGAIN.",401);
    }

    try
    {
        const result = await axios.get(
            `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
            {
                headers:{
                    Authorization: `Bearer ${user.AccessToken}`,
                    Accept: "application/vnd.github+json"
                },
                params:{
                    state: "open",
                    per_page: 100
                }
            }
        );

        const data = Array.isArray(result.data)
            ? result.data.map((pullRequest) => ({
                title: pullRequest.title,
                number: pullRequest.number,
                author: pullRequest.user?.login || "Unknown",
                sourceBranch: pullRequest.head?.ref || "Unknown",
                targetBranch: pullRequest.base?.ref || "Unknown",
                createdAt: pullRequest.created_at,
                link: pullRequest.html_url
            }))
            : [];

        return res.status(200).json({data, message:"OPEN PULL REQUESTS FROM GITHUB API"});
    }
    catch(error)
    {
        const githubStatus = error.response?.status;

        if(githubStatus === 404)
        {
            throw new AppError("REPOSITORY NOT FOUND OR NOT ACCESSIBLE.",404);
        }

        if(githubStatus === 401)
        {
            throw new AppError("GITHUB ACCESS TOKEN IS INVALID OR EXPIRED. PLEASE SIGN IN AGAIN.",401);
        }

        if(githubStatus === 403 || githubStatus === 429)
        {
            throw new AppError("GITHUB API RATE LIMIT EXCEEDED OR ACCESS WAS FORBIDDEN.",429);
        }

        throw new AppError("FAILED TO FETCH OPEN PULL REQUESTS FROM GITHUB.",502);
    }
}

export const fetchReviewedFiles = async(req,res)=>{
    const owner = req.params.owner;
    const repo = req.params.repo;

    if(!owner || !repo)
    {
        throw new AppError("OWNER AND REPO ARE REQUIRED",400);
    }

    const reviews = await Review.find({
        user: req.user._id,
        repository: repo,
    })
        .sort({ updatedAt: -1 })
        .lean();

    const data = reviews.map((item) => {
        let review = item.review;

        if(typeof review === "string")
        {
            try
            {
                review = JSON.parse(review);
            }
            catch
            {
                review = {};
            }
        }

        return {
            filePath: item.filePath,
            score: review?.ratings?.overall ?? null,
            verdict: review?.summary?.deployment_verdict ?? "NOT_READY",
            reviewedAt: item.updatedAt,
        };
    });

    return res.status(200).json({data, message:"REVIEWED FILES FROM DATABASE"});
}

export const fetchContent = async(req,res)=>{
    
        const id = req.user._id;

        const owner = req.params.owner;
        const repo  = req.params.repo;
        const path = req.params.path;

        if(!owner || !repo || !path)
        {
            throw new AppError("OWNER, REPO AND PATH ARE REQUIRED",400);
        }

        const result = await axios.get(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`,{
            headers:{
                Authorization: `Bearer ${req.user.AccessToken}`,
                Accept: "application/vnd.github+json"
            }
        })

        return res.status(200).json(result.data);
}

export const fetchDescription = async(req,res)=>{
    const id = req.user._id;
    const repo = req.params.repo;

    if(!repo)
    {
        throw new AppError("REPO IS REQUIRED",400);
    }
}
