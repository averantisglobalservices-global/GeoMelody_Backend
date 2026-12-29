import {
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
} from 'class-validator';

export class VerifyOtpDto {
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  loginId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{4}$/)
  otp!: string;
}