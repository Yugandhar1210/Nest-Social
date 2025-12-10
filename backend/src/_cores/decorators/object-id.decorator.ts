import { Transform } from 'class-transformer';

export const ObjectId = () => {
  return Transform(({ obj }) => {
    const identifier = obj?.id ?? obj?._id;
    return identifier ? identifier.toString() : identifier;
  });
};
