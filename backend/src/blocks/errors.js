export class RegistryError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = 'RegistryError';
    this.code = code;
    this.details = details;
  }
}
