import { handleAIRequest } from "../src/lib/ai-api";

const aiHandler = {
  fetch(request: Request) {
    return handleAIRequest(request);
  },
};

export default aiHandler;
