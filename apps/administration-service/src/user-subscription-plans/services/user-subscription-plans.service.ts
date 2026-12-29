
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

  async findAll(countryCode?: string) {
    return this.databaseService.userSubscriptionPlan.findMany({
      where: {
        deletedAt: null,
        ...(countryCode && { countryCode }),
      },
      include: {
        features: {
          orderBy: { sortOrder: 'asc' },
        },
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async findOne(id: string) {
    const plan = await this.databaseService.userSubscriptionPlan.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: {
        features: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    if (!plan) {
      throw new NotFoundException('User subscription plan not found');
    }

    return plan;
  }

 
async create(dto: CreateUserSubscriptionPlanDto) {
  // Validate request body before accessing properties
  if (!dto || typeof dto !== 'object') {
    throw new ConflictException('Invalid request body');
  }

  if (typeof dto.name !== 'string' || !dto.name.trim()) {
    throw new ConflictException('Plan name is required');
  }

  if (!Array.isArray(dto.features) || dto.features.length === 0) {
    throw new ConflictException('At least one subscription feature is required');
  }

  const name = dto.name.trim();

  const features = dto.features.map((feature, index) => {
    if (
      !feature ||
      typeof feature.title !== 'string' ||
      !feature.title.trim()
    ) {
      throw new ConflictException(
        `Feature title is required at position ${index + 1}`,
      );
    }

    return {
      title: feature.title.trim(),
      sortOrder: feature.sortOrder ?? index,
    };
  });

  this.validateCountryCurrency(dto.countryCode, dto.currency);

  const existingPlan =
    await this.databaseService.userSubscriptionPlan.findFirst({
      where: {
        countryCode: dto.countryCode,
        name: {
          equals: name,
          mode: 'insensitive',
        },
        billingInterval: dto.billingInterval,
        deletedAt: null,
      },
    });

  if (existingPlan) {
    throw new ConflictException(
      'Subscription plan with this name and billing interval already exists for this country',
    );
  }

  return this.databaseService.userSubscriptionPlan.create({
    data: {
      countryCode: dto.countryCode,
      name,
      description: dto.description,
      price: dto.price,
      currency: dto.currency,
      billingInterval: dto.billingInterval,
      isRecommended: dto.isRecommended ?? false,
      status: dto.status ?? 1,
      sortOrder: dto.sortOrder ?? 0,

      features: {
        create: features,
      },
    },
    include: {
      features: {
        orderBy: { sortOrder: 'asc' },
      },
    },
  });
}


  async update(id: string, dto: UpdateUserSubscriptionPlanDto) {
    const plan = await this.findOne(id);

    const countryCode = dto.countryCode ?? plan.countryCode;
    const currency = dto.currency ?? plan.currency;
    const name = dto.name?.trim() ?? plan.name;
    const billingInterval = dto.billingInterval ?? plan.billingInterval;

    this.validateCountryCurrency(countryCode, currency);

    if (
      dto.name !== undefined ||
      dto.countryCode !== undefined ||
      dto.billingInterval !== undefined
    ) {
      const existingPlan =
        await this.databaseService.userSubscriptionPlan.findFirst({
          where: {
            countryCode,
            name: {
              equals: name,
              mode: 'insensitive',
            },
            billingInterval,
            deletedAt: null,
            NOT: { id },
          },
        });

      if (existingPlan) {
        throw new ConflictException(
          'Subscription plan with this name and billing interval already exists for this country',
        );
      }
    }

    return this.databaseService.$transaction(async (tx) => {
      if (dto.features !== undefined) {
        await tx.userSubscriptionPlanFeature.deleteMany({
          where: { userSubscriptionPlanId: id },
        });
      }

      return tx.userSubscriptionPlan.update({
        where: { id },
        data: {
          ...(dto.countryCode !== undefined && {
            countryCode: dto.countryCode,
          }),
          ...(dto.name !== undefined && { name }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.price !== undefined && { price: dto.price }),
          ...(dto.currency !== undefined && { currency }),
          ...(dto.billingInterval !== undefined && {
            billingInterval,
          }),
          ...(dto.isRecommended !== undefined && {
            isRecommended: dto.isRecommended,
          }),
          ...(dto.status !== undefined && { status: dto.status }),
          ...(dto.sortOrder !== undefined && {
            sortOrder: dto.sortOrder,
          }),

          ...(dto.features !== undefined && {
            features: {
              create: dto.features.map((feature, index) => ({
                title: feature.title.trim(),
                sortOrder: feature.sortOrder ?? index,
              })),
            },
          }),
        },
        include: {
          features: {
            orderBy: { sortOrder: 'asc' },
          },
        },
      });
    });
  }

  async updateStatus(id: string, status: number) {
    await this.findOne(id);

    return this.databaseService.userSubscriptionPlan.update({
      where: { id },
      data: { status },
      include: {
        features: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });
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
}
