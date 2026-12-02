import { createUploadMiddleware } from "../../../shared/middleware/multer.js";

const upload = createUploadMiddleware({
  maxFileSizeBytes: 8 * 1024 * 1024,
  allowPdf: true,
});

export default upload;
