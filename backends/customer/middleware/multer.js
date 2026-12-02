import { createUploadMiddleware } from "../../../shared/middleware/multer.js";

const upload = createUploadMiddleware({
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowPdf: false,
});

export default upload;
