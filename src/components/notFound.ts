// The owner's own deletes are not news (issue #183): see NotFoundNotice.
let quietUntil = 0;

/** Call just before deleting from the thing's own page: the redirect that follows is the owner's doing. */
export function quietNotFound() {
  quietUntil = Date.now() + 3000;
}

export const isQuiet = () => Date.now() < quietUntil;
