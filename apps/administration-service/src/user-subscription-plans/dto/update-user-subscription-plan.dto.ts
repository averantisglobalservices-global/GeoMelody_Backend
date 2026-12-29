import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { UserSubscriptionPlanFeatureDto } from './user-subscription-plan-feature.dto';

export class UpdateUserSubscriptionPlanDto {
  @IsOptional()
  @IsString()
  @IsIn(['IN', 'US'])
  countryCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price?: number;

  @IsOptional()
  @IsString()
  @IsIn(['INR', 'USD'])
  currency?: string;

  @IsOptional()
  @IsString()
  @IsIn(['MONTHLY', 'YEARLY'])
  billingInterval?: 'MONTHLY' | 'YEARLY';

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

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UserSubscriptionPlanFeatureDto)
  features?: UserSubscriptionPlanFeatureDto[];
}