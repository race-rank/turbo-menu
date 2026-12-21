export const AVATAR_SIZE = 256;

/** The largest centred square inside a width×height picture, in whole pixels. */
export const squareCropRect = (width: number, height: number) => {
  const size = Math.min(width, height);
  return { sx: Math.floor((width - size) / 2), sy: Math.floor((height - size) / 2), size };
};
