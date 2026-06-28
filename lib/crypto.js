const CryptoUtils = {
  async hashPassword(password, salt) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + salt);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  },

  generateSalt() {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(salt)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  },

  async verifyPassword(password, storedHash, salt) {
    const hash = await this.hashPassword(password, salt);
    return hash === storedHash;
  },

  getRandomSentence() {
    const sentences = CONSTANTS.DETERRENT_SENTENCES;
    const index = Math.floor(Math.random() * sentences.length);
    return sentences[index];
  }
};

if (typeof window !== 'undefined') {
  window.CryptoUtils = CryptoUtils;
}
