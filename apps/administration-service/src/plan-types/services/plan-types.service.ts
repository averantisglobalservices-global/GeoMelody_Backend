
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '@geomelody/database';

import { CreatePlanTypeDto } from '../dto/create-plan-type.dto';
import { UpdatePlanTypeDto } from '../dto/update-plan-type.dto';

@Injectable()
export class PlanTypesService {
  constructor(private readonly databaseService: DatabaseService) {}

  private formatPlanType(planType: any) {
    return {
      ...planType,
      deviceLabel: `${planType.deviceLimit} ${
        planType.deviceLimit === 1 ? 'Device' : 'Devices'
      }`,
    };
  }

  async findAll() {
    const planTypes = await this.databaseService.planType.findMany({
      where: {
        deletedAt: null,
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return planTypes.map((item) => this.formatPlanType(item));
  }

  async findActive() {
    const planTypes = await this.databaseService.planType.findMany({
      where: {
        deletedAt: null,
        status: 1,
      },
      orderBy: [
        { sortOrder: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return planTypes.map((item) => this.formatPlanType(item));
  }

  async findOne(id: string) {
    const planType = await this.databaseService.planType.findFirst({
      where: {
        id,
        deletedAt: null,
      },
    });

    if (!planType) {
      throw new NotFoundException('Plan type not found');
    }

    return this.formatPlanType(planType);
  }

  async create(dto: CreatePlanTypeDto) {
    const planType = dto.planType.trim();

    const existing = await this.databaseService.planType.findFirst({
      where: {
        planType: {
          equals: planType,
          mode: 'insensitive',
        },
        deletedAt: null,
      },
    });

    if (existing) {
      throw new ConflictException('Plan type already exists');
    }

    const created = await this.databaseService.planType.create({
      data: {
        planType,
        deviceLimit: dto.deviceLimit,
        sortOrder: dto.sortOrder ?? 0,
        status: 1,
      },
    });

    return this.formatPlanType(created);
  }

  async update(id: string, dto: UpdatePlanTypeDto) {
    await this.findOne(id);

    if (dto.planType) {
      const planType = dto.planType.trim();

      const existing = await this.databaseService.planType.findFirst({
        where: {
          id: { not: id },
          planType: {
            equals: planType,
            mode: 'insensitive',
          },
          deletedAt: null,
        },
      });

      if (existing) {
        throw new ConflictException('Plan type already exists');
      }

      dto.planType = planType;
    }

    const updated = await this.databaseService.planType.update({
      where: { id },
      data: dto,
    });

    return this.formatPlanType(updated);
  }

  async updateStatus(id: string, status: number) {
    await this.findOne(id);

    const updated = await this.databaseService.planType.update({
      where: { id },
      data: { status },
    });

    return this.formatPlanType(updated);
  }

  async remove(id: string) {
    await this.findOne(id);

    await this.databaseService.planType.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 0,
      },
    });

    return {
      message: 'Plan type deleted successfully',
    };
  }
}
