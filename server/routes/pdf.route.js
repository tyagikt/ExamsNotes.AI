import express from "express"
import { optionalAuth } from "../middleware/isAuth.js";

import { pdfDownload } from "../controllers/pdf.controller.js"



const pdfRouter = express.Router()


pdfRouter.post("/generate-pdf", optionalAuth, pdfDownload);

export default pdfRouter