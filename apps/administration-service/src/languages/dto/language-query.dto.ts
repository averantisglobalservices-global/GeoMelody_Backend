
import { IsIn, IsInt } from 'class-validator';

export class UpdateLanguageStatusDto {
  @IsInt()
  @IsIn([0, 1])
  status!: number;
}
