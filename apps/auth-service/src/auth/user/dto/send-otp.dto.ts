
import {
  IsNotEmpty,
  IsString,
  Matches,
} from 'class-validator';

export class SendOtpDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{0,3}$/, {
    message: 'Invalid country code.',
  })
  countryCode!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{6,15}$/, {
    message: 'Mobile number must contain 6 to 15 digits.',
  })
  mobile!: string;
}
