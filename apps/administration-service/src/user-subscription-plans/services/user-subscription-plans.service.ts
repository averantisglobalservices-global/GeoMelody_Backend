
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { DatabaseService } from '@geomelody/database';

import { CreateUserSubscriptionPlanDto } from '../dto/create-user-subscription-plan.dto';
import { UpdateUserSubscriptionPlanDto } from '../dto/update-user-subscription-plan.dto';

@Injectable()
export class UserSubscriptionPlansService {
  constructor(
    private readonly databaseService: DatabaseService,
  ) {}

  private readonly intervalMonths = {
    MONTHLY: 1,
    QUARTERLY: 3,
    HALF_YEARLY: 6,
    YEARLY: 12,
  };

  private roundAmount(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  private validateCountryCurrency(
    countryCode: string,
    currency: string,
  ) {
    const expectedCurrency: Record<string, string> = {
      IN: 'INR',
      US: 'USD',
    };

    if (expectedCurrency[countryCode] !== currency) {
      throw new ConflictException(
        'Currency does not match the selected country',
      );
    }
  }

  private validateIntervalPricing(
    currentPrice: number,
    discountPrice: number,
    userSavePrice: number,
    perMonthPrice: number,
    discount: number,
    months: number,
    intervalName: string,
  ) {
    const expectedDiscountPrice = this.roundAmount(
      currentPrice * (1 - discount / 100),
    );

    const expectedSavePrice = this.roundAmount(
      currentPrice - expectedDiscountPrice,
    );

    const expectedPerMonthPrice = this.roundAmount(
      expectedDiscountPrice / months,
    );

    if (
      this.roundAmount(discountPrice) !== expectedDiscountPrice ||
      this.roundAmount(userSavePrice) !== expectedSavePrice ||
      this.roundAmount(perMonthPrice) !== expectedPerMonthPrice
    ) {
      throw new ConflictException(
        `Invalid ${intervalName} pricing calculation`,
      );
    }
  }

  private formatPlan(plan: any) {
    const intervals = plan.billingIntervals ?? [];

    const getInterval = (billingInterval: string) => {
      const item = intervals.find(
        (interval: any) =>
          interval.billingInterval === billingInterval,
      );

      if (!item) {
        return {
          enabled: false,
          currentPrice: 0,
          discountPercent: 0,
          discountPrice: 0,
          userSavePrice: 0,
          perMonthPrice: 0,
        };
      }

      return {
        enabled: item.enabled,
        currentPrice: Number(item.currentPrice),
        discountPercent: Number(item.discountPercent),
        discountPrice: Number(item.discountPrice),
        userSavePrice: Number(item.userSavePrice),
        perMonthPrice: Number(item.perMonthPrice),
      };
    };

    const { billingIntervals: _billingIntervals, ...planData } = plan;

    return {
      ...planData,
      price: Number(plan.price),
      planType: plan.planType
        ? {
            id: plan.planType.id,
            planType: plan.planType.planType,
            deviceLimit: plan.planType.deviceLimit,
            deviceLabel: `${plan.planType.deviceLimit} ${
              plan.planType.deviceLimit === 1 ? 'Device' : 'Devices'
            }`,
          }
        : null,
      billingIntervals: {
        monthly: getInterval('MONTHLY'),
        quarterly: getInterval('QUARTERLY'),
        halfYearly: getInterval('HALF_YEARLY'),
        yearly: getInterval('YEARLY'),
      },
    };
  }

  private getPlanInclude() {
    return {
      planType: true,
      features: {
        orderBy: { sortOrder: 'asc' as const },
      },
      billingIntervals: true,
    };
  }

  async findAll(countryCode?: string) {
    const plans =
      await this.databaseService.userSubscriptionPlan.findMany({
        where: {
          deletedAt: null,
          ...(countryCode && { countryCode }),
        },
        include: this.getPlanInclude(),
        orderBy: [
          { sortOrder: 'asc' },
          { createdAt: 'desc' },
        ],
      });

    return plans.map((plan) => this.formatPlan(plan));
  }

  async findOne(id: string) {
    const plan =
      await this.databaseService.userSubscriptionPlan.findFirst({
        where: {
          id,
          deletedAt: null,
        },
        include: this.getPlanInclude(),
      });

    if (!plan) {
      throw new NotFoundException(
        'User subscription plan not found',
      );
    }

    return this.formatPlan(plan);
  }

  async create(dto: CreateUserSubscriptionPlanDto) {
    if (!dto || typeof dto !== 'object') {
      throw new ConflictException('Invalid request body');
    }

    if (!dto.name?.trim()) {
      throw new ConflictException('Plan name is required');
    }

    if (
      !Array.isArray(dto.features) ||
      dto.features.length === 0
    ) {
      throw new ConflictException(
        'At least one subscription feature is required',
      );
    }

    this.validateCountryCurrency(
      dto.countryCode,
      dto.currency,
    );

    if (
      this.roundAmount(dto.price) !==
      this.roundAmount(dto.monthlyPrice)
    ) {
      throw new ConflictException(
        'Price and monthlyPrice must be equal',
      );
    }

    const name = dto.name.trim();

    const planType =
      await this.databaseService.planType.findFirst({
        where: {
          id: dto.planType,
          status: 1,
          deletedAt: null,
        },
      });

    if (!planType) {
      throw new NotFoundException(
        'Selected active plan type not found',
      );
    }

    const existingPlan =
      await this.databaseService.userSubscriptionPlan.findFirst({
        where: {
          countryCode: dto.countryCode,
          name: {
            equals: name,
            mode: 'insensitive',
          },
          deletedAt: null,
        },
      });

    if (existingPlan) {
      throw new ConflictException(
        'Subscription plan with this name already exists for this country',
      );
    }

    const features = dto.features.map((feature, index) => {
      if (!feature?.title?.trim()) {
        throw new ConflictException(
          `Feature title is required at position ${index + 1}`,
        );
      }

      return {
        title: feature.title.trim(),
        sortOrder: feature.sortOrder ?? index,
      };
    });

    const billingIntervals: Array<{
      billingInterval:
        | 'MONTHLY'
        | 'QUARTERLY'
        | 'HALF_YEARLY'
        | 'YEARLY';
      currentPrice: number;
      discountPercent: number;
      discountPrice: number;
      userSavePrice: number;
      perMonthPrice: number;
      enabled: boolean;
    }> = [];

    // MONTHLY
    billingIntervals.push({
      billingInterval: 'MONTHLY',
      currentPrice: dto.monthlyPrice,
      discountPercent: 0,
      discountPrice: dto.monthlyPrice,
      userSavePrice: 0,
      perMonthPrice: dto.monthlyPrice,
      enabled: true,
    });

    // QUARTERLY
    if (dto.quarterly) {
      const item = dto.quarterly;

      this.validateIntervalPricing(
        item.quarterlyCurrentPrice,
        item.quarterlyDiscountPrice,
        item.quarterlyUserSavePrice,
        item.quarterlyPerMonthPrice,
        item.quarterlyDiscount,
        3,
        'quarterly',
      );

      billingIntervals.push({
        billingInterval: 'QUARTERLY',
        currentPrice: item.quarterlyCurrentPrice,
        discountPercent: item.quarterlyDiscount,
        discountPrice: item.quarterlyDiscountPrice,
        userSavePrice: item.quarterlyUserSavePrice,
        perMonthPrice: item.quarterlyPerMonthPrice,
        enabled: true,
      });
    }

    // HALF YEARLY
    if (dto.halfYearly) {
      const item = dto.halfYearly;

      this.validateIntervalPricing(
        item.halfYearlyCurrentPrice,
        item.halfYearlyDiscountPrice,
        item.halfYearlyUserSavePrice,
        item.halfYearlyPerMonthPrice,
        item.halfYearlyDiscount,
        6,
        'half-yearly',
      );

      billingIntervals.push({
        billingInterval: 'HALF_YEARLY',
        currentPrice: item.halfYearlyCurrentPrice,
        discountPercent: item.halfYearlyDiscount,
        discountPrice: item.halfYearlyDiscountPrice,
        userSavePrice: item.halfYearlyUserSavePrice,
        perMonthPrice: item.halfYearlyPerMonthPrice,
        enabled: true,
      });
    }

    // YEARLY
    if (dto.yearly) {
      const item = dto.yearly;

      this.validateIntervalPricing(
        item.yearlyCurrentPrice,
        item.yearlyDiscountPrice,
        item.yearlyUserSavePrice,
        item.yearlyPerMonthPrice,
        item.yearlyDiscount,
        12,
        'yearly',
      );

      billingIntervals.push({
        billingInterval: 'YEARLY',
        currentPrice: item.yearlyCurrentPrice,
        discountPercent: item.yearlyDiscount,
        discountPrice: item.yearlyDiscountPrice,
        userSavePrice: item.yearlyUserSavePrice,
        perMonthPrice: item.yearlyPerMonthPrice,
        enabled: true,
      });
    }

    const created =
      await this.databaseService.$transaction(async (tx) => {
        return tx.userSubscriptionPlan.create({
          data: {
            countryCode: dto.countryCode,
            planTypeId: dto.planType,
            name,
            description: dto.description,
            price: dto.price,
            currency: dto.currency,
            isRecommended: dto.isRecommended ?? false,
            status: dto.status ?? 1,
            sortOrder: dto.sortOrder ?? 0,

            features: {
              create: features,
            },

            billingIntervals: {
              create: billingIntervals,
            },
          },
          include: this.getPlanInclude(),
        });
      });

    return this.formatPlan(created);
  }

  async update(
    id: string,
    dto: UpdateUserSubscriptionPlanDto,
  ) {
    const plan = await this.findOne(id);

    if (!dto || typeof dto !== 'object') {
      throw new ConflictException('Invalid request body');
    }

    if (dto.name !== undefined && !dto.name.trim()) {
      throw new ConflictException('Plan name is required');
    }

    const countryCode = dto.countryCode ?? plan.countryCode;
    const currency = dto.currency ?? plan.currency;
    const name = dto.name?.trim() ?? plan.name;

    this.validateCountryCurrency(countryCode, currency);

    // If both monthly price fields are supplied, they must match.
    if (
      dto.price !== undefined &&
      dto.monthlyPrice !== undefined &&
      this.roundAmount(dto.price) !==
        this.roundAmount(dto.monthlyPrice)
    ) {
      throw new ConflictException(
        'Price and monthlyPrice must be equal',
      );
    }

    // Validate duplicate plan name.
    if (
      dto.name !== undefined ||
      dto.countryCode !== undefined
    ) {
      const existingPlan =
        await this.databaseService.userSubscriptionPlan.findFirst({
          where: {
            countryCode,
            name: {
              equals: name,
              mode: 'insensitive',
            },
            deletedAt: null,
            NOT: { id },
          },
        });

      if (existingPlan) {
        throw new ConflictException(
          'Subscription plan with this name already exists for this country',
        );
      }
    }

    // Validate Plan Type if supplied.
    if (dto.planType !== undefined) {
      const planType =
        await this.databaseService.planType.findFirst({
          where: {
            id: dto.planType,
            status: 1,
            deletedAt: null,
          },
        });

      if (!planType) {
        throw new NotFoundException(
          'Selected active plan type not found',
        );
      }
    }

    // Validate feature titles before starting the transaction.
    const features =
      dto.features?.map((feature, index) => {
        if (!feature?.title?.trim()) {
          throw new ConflictException(
            `Feature title is required at position ${index + 1}`,
          );
        }

        return {
          title: feature.title.trim(),
          sortOrder: feature.sortOrder ?? index,
        };
      });

    // Prepare monthly price.
    const monthlyPrice =
      dto.monthlyPrice ?? dto.price;

    // Prepare interval updates.
    const intervalUpdates: Array<{
      billingInterval:
        | 'MONTHLY'
        | 'QUARTERLY'
        | 'HALF_YEARLY'
        | 'YEARLY';
      currentPrice: number;
      discountPercent: number;
      discountPrice: number;
      userSavePrice: number;
      perMonthPrice: number;
      enabled: boolean;
    }> = [];

    if (monthlyPrice !== undefined) {
      intervalUpdates.push({
        billingInterval: 'MONTHLY',
        currentPrice: monthlyPrice,
        discountPercent: 0,
        discountPrice: monthlyPrice,
        userSavePrice: 0,
        perMonthPrice: monthlyPrice,
        enabled: true,
      });
    }

    if (dto.quarterly) {
      const item = dto.quarterly;

      this.validateIntervalPricing(
        item.quarterlyCurrentPrice,
        item.quarterlyDiscountPrice,
        item.quarterlyUserSavePrice,
        item.quarterlyPerMonthPrice,
        item.quarterlyDiscount,
        3,
        'quarterly',
      );

      intervalUpdates.push({
        billingInterval: 'QUARTERLY',
        currentPrice: item.quarterlyCurrentPrice,
        discountPercent: item.quarterlyDiscount,
        discountPrice: item.quarterlyDiscountPrice,
        userSavePrice: item.quarterlyUserSavePrice,
        perMonthPrice: item.quarterlyPerMonthPrice,
        enabled: true,
      });
    }

    if (dto.halfYearly) {
      const item = dto.halfYearly;

      this.validateIntervalPricing(
        item.halfYearlyCurrentPrice,
        item.halfYearlyDiscountPrice,
        item.halfYearlyUserSavePrice,
        item.halfYearlyPerMonthPrice,
        item.halfYearlyDiscount,
        6,
        'half-yearly',
      );

      intervalUpdates.push({
        billingInterval: 'HALF_YEARLY',
        currentPrice: item.halfYearlyCurrentPrice,
        discountPercent: item.halfYearlyDiscount,
        discountPrice: item.halfYearlyDiscountPrice,
        userSavePrice: item.halfYearlyUserSavePrice,
        perMonthPrice: item.halfYearlyPerMonthPrice,
        enabled: true,
      });
    }

    if (dto.yearly) {
      const item = dto.yearly;

      this.validateIntervalPricing(
        item.yearlyCurrentPrice,
        item.yearlyDiscountPrice,
        item.yearlyUserSavePrice,
        item.yearlyPerMonthPrice,
        item.yearlyDiscount,
        12,
        'yearly',
      );

      intervalUpdates.push({
        billingInterval: 'YEARLY',
        currentPrice: item.yearlyCurrentPrice,
        discountPercent: item.yearlyDiscount,
        discountPrice: item.yearlyDiscountPrice,
        userSavePrice: item.yearlyUserSavePrice,
        perMonthPrice: item.yearlyPerMonthPrice,
        enabled: true,
      });
    }

    return this.databaseService.$transaction(async (tx) => {
      // Replace features only when the frontend supplies them.
      if (features !== undefined) {
        await tx.userSubscriptionPlanFeature.deleteMany({
          where: {
            userSubscriptionPlanId: id,
          },
        });
      }

      // Update the main subscription plan.
      await tx.userSubscriptionPlan.update({
        where: { id },
        data: {
          ...(dto.countryCode !== undefined && {
            countryCode: dto.countryCode,
          }),

          ...(dto.planType !== undefined && {
            planTypeId: dto.planType,
          }),

          ...(dto.name !== undefined && {
            name,
          }),

          ...(dto.description !== undefined && {
            description: dto.description,
          }),

          ...(monthlyPrice !== undefined && {
            price: monthlyPrice,
          }),

          ...(dto.currency !== undefined && {
            currency,
          }),

          ...(dto.isRecommended !== undefined && {
            isRecommended: dto.isRecommended,
          }),

          ...(dto.status !== undefined && {
            status: dto.status,
          }),

          ...(dto.sortOrder !== undefined && {
            sortOrder: dto.sortOrder,
          }),

          ...(features !== undefined && {
            features: {
              create: features,
            },
          }),
        },
      });

      // Upsert only the intervals supplied by the frontend.
      for (const interval of intervalUpdates) {
        await tx.userSubscriptionPlanBillingInterval.upsert({
          where: {
            userSubscriptionPlanId_billingInterval: {
              userSubscriptionPlanId: id,
              billingInterval: interval.billingInterval,
            },
          },
          create: {
            userSubscriptionPlanId: id,
            ...interval,
          },
          update: {
            currentPrice: interval.currentPrice,
            discountPercent: interval.discountPercent,
            discountPrice: interval.discountPrice,
            userSavePrice: interval.userSavePrice,
            perMonthPrice: interval.perMonthPrice,
            enabled: interval.enabled,
          },
        });
      }

      const updated =
        await tx.userSubscriptionPlan.findUnique({
          where: { id },
          include: this.getPlanInclude(),
        });

      if (!updated) {
        throw new NotFoundException(
          'User subscription plan not found',
        );
      }

      return this.formatPlan(updated);
    });
  }

  async updateStatus(id: string, status: number) {
    await this.findOne(id);

    const updated =
      await this.databaseService.userSubscriptionPlan.update({
        where: { id },
        data: { status },
        include: this.getPlanInclude(),
      });

    return this.formatPlan(updated);
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.databaseService.userSubscriptionPlan.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 0,
      },
    });
  }
}
