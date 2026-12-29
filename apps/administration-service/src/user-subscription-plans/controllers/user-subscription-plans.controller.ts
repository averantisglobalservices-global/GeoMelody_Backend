
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
} from '@geomelody/auth';

import { CreateUserSubscriptionPlanDto } from '../dto/create-user-subscription-plan.dto';
import { UpdateUserSubscriptionPlanDto } from '../dto/update-user-subscription-plan.dto';
import { UpdateUserSubscriptionPlanStatusDto } from '../dto/update-user-subscription-plan-status.dto';
import { UserSubscriptionPlansService } from '../services/user-subscription-plans.service';

@Controller('api/v1/admin/user-subscription-plans')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UserSubscriptionPlansController {
  constructor(
    private readonly userSubscriptionPlansService: UserSubscriptionPlansService,
  ) {}

  @Get()
  @Permissions('USER_SUBSCRIPTION_PLAN_VIEW')
  async findAll(@Query('countryCode') countryCode?: string) {
    const data =
      await this.userSubscriptionPlansService.findAll(countryCode);

    return {
      success: true,
      message: 'User subscription plans fetched successfully',
      data,
    };
  }

  @Get(':id')
  @Permissions('USER_SUBSCRIPTION_PLAN_VIEW')
  async findOne(@Param('id') id: string) {
    const data = await this.userSubscriptionPlansService.findOne(id);

    return {
      success: true,
      message: 'User subscription plan fetched successfully',
      data,
    };
  }

  @Post()
  @Permissions('USER_SUBSCRIPTION_PLAN_CREATE')
  async create(@Body() dto: CreateUserSubscriptionPlanDto) {
    console.log('CONTROLLER BODY:', dto);
    const data = await this.userSubscriptionPlansService.create(dto);

    return {
      success: true,
      message: 'User subscription plan created successfully',
      data,
    };
  }

  @Patch(':id')
  @Permissions('USER_SUBSCRIPTION_PLAN_UPDATE')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateUserSubscriptionPlanDto,
  ) {
    const data = await this.userSubscriptionPlansService.update(id, dto);

    return {
      success: true,
      message: 'User subscription plan updated successfully',
      data,
    };
  }

  @Patch(':id/status')
  @Permissions('USER_SUBSCRIPTION_PLAN_STATUS_UPDATE')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserSubscriptionPlanStatusDto,
  ) {
    const data = await this.userSubscriptionPlansService.updateStatus(
      id,
      dto.status,
    );

    return {
      success: true,
      message: 'User subscription plan status updated successfully',
      data,
    };
  }

  @Delete(':id')
  @Permissions('USER_SUBSCRIPTION_PLAN_DELETE')
  async remove(@Param('id') id: string) {
    const data = await this.userSubscriptionPlansService.remove(id);

    return {
      success: true,
      message: 'User subscription plan deleted successfully',
      data,
    };
  }
}
