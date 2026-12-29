import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import { UserDeviceInfoDto } from './user-device-info.dto';

export class SendOtpDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{6,15}$/)
  mobile!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^\+[1-9]\d{0,3}$/)
  countryCallCode!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z]{2}$/)
  countryCode!: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => UserDeviceInfoDto)
  deviceInfo?: UserDeviceInfoDto;
}