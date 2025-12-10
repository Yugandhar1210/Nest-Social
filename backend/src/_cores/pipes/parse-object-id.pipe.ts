import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { isUUID } from 'class-validator';

@Injectable()
export class ParseObjectIdPipe implements PipeTransform {
  transform(value: string) {
    if (!isUUID(value, '4')) {
      throw new BadRequestException(`The object id: ${value} invalid`);
    }
    return value;
  }
}
