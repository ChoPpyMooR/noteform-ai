const errors = {
  INVALID_INPUT: [400, "Enter non-empty notes and a valid time zone."],
  INPUT_TOO_LARGE: [413, "Keep your notes under 10,001 characters."],
  RATE_LIMITED: [429, "Too many requests. Try again later."],
  CONFIGURATION_ERROR: [500, "Check the server's provider configuration."],
  INTERNAL_ERROR: [500, "Something went wrong. Please try again."],
  INVALID_LLM_OUTPUT: [
    502,
    "The assistant returned an invalid result. Try again.",
  ],
  PROVIDER_UNAVAILABLE: [503, "The assistant is unavailable. Try again later."],
  PROVIDER_TIMEOUT: [504, "Extraction timed out. Please try again."],
} as const;
export class AppError extends Error {
  constructor(public code: keyof typeof errors) {
    super(errors[code][1]);
  }
  response() {
    return Response.json(
      { success: false, error: { code: this.code, message: this.message } },
      { status: errors[this.code][0] },
    );
  }
}
