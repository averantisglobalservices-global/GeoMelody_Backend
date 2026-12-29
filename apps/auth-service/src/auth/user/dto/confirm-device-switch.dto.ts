import {
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class ConfirmDeviceSwitchDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2048)
  switchToken!: string;
}