import { ClassConstructor, plainToInstance } from 'class-transformer';

export function transformDto<T>(
  dto: ClassConstructor<T>,
  instance: unknown,
): T {
  return plainToInstance(dto, instance, {
    excludeExtraneousValues: true,
  });
}
