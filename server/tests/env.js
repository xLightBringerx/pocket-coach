// Settings used only while tests run (your real .env is never used)
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-characters-long";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.HEALTH_DATA_KEY = "dGVzdC1vbmx5LWtleS10aGF0LWlzLTMyLWJ5dGVzISE="; // fake 32-byte key, tests only