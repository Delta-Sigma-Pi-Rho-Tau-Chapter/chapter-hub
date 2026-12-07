// Where brothers send chapter payments. Change the handle here if the chapter's Venmo changes.
export const venmo = {
  handle: "dsprhotau", // without the @
  get url() {
    return `https://venmo.com/u/${this.handle}`;
  },
};
