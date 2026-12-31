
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
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { UserSubscriptionPlanFeatureDto } from './user-subscription-plan-feature.dto';

export class QuarterlyBillingDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  quarterlyCurrentPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  quarterlyDiscountPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  quarterlyUserSavePrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  quarterlyPerMonthPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  quarterlyDiscount!: number;
}

export class HalfYearlyBillingDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  halfYearlyCurrentPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  halfYearlyDiscountPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  halfYearlyUserSavePrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  halfYearlyPerMonthPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  halfYearlyDiscount!: number;
}

export class YearlyBillingDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  yearlyCurrentPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  yearlyDiscountPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  yearlyUserSavePrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  yearlyPerMonthPrice!: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  yearlyDiscount!: number;
}

export class CreateUserSubscriptionPlanDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['IN', 'US'])
  countryCode!: string;

  @IsString()
  @IsNotEmpty()
  planType!: string;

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

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  monthlyPrice!: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => QuarterlyBillingDto)
  quarterly?: QuarterlyBillingDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => HalfYearlyBillingDto)
  halfYearly?: HalfYearlyBillingDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => YearlyBillingDto)
  yearly?: YearlyBillingDto;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UserSubscriptionPlanFeatureDto)
  features!: UserSubscriptionPlanFeatureDto[];

  @IsOptional()
  @IsBoolean()
  isRecommended?: boolean;

  @IsString()
  @IsNotEmpty()
  @IsIn(['INR', 'USD'])
  currency!: string;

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
}
