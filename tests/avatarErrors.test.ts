import { expect, it } from 'vitest';
import { UnreadablePictureError, pictureSaveErrorTitle } from '../src/services/avatarErrors';

it('says the picture could not be read only when decoding or encoding failed', () => {
  expect(pictureSaveErrorTitle(new UnreadablePictureError())).toBe('That picture could not be read.');
  expect(new UnreadablePictureError()).toBeInstanceOf(Error);
});

it('says the save failed for anything else (upload, rules, network, profile)', () => {
  expect(pictureSaveErrorTitle(new Error('storage/unauthorized'))).toBe('Could not save your picture. Please try again.');
  expect(pictureSaveErrorTitle('offline')).toBe('Could not save your picture. Please try again.');
});
