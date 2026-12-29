import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { UserSubscriptionPlanFeatureDto } from './user-subscription-plan-feature.dto';

export class CreateUserSubscriptionPlanDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['IN', 'US'])
  countryCode!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price!: number;

  @IsString()
  @IsNotEmpty()
  @IsIn(['INR', 'USD'])
  currency!: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['MONTHLY', 'YEARLY'])
  billingInterval!: 'MONTHLY' | 'YEARLY';

  @IsOptional()
  @IsBoolean()
  isRecommended?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn([0, 1])
  status?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UserSubscriptionPlanFeatureDto)
  features!: UserSubscriptionPlanFeatureDto[];
}