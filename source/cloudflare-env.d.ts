declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    LABS_OWNER_EMAIL?: string;
    OPENAI_API_KEY?: string;
    BUCKET?: R2Bucket;
  }
}
