
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
} from '@geomelody/auth';

import { PlanTypesService } from '../services/plan-types.service';
import { CreatePlanTypeDto } from '../dto/create-plan-type.dto';
import { UpdatePlanTypeDto } from '../dto/update-plan-type.dto';
import { UpdatePlanTypeStatusDto } from '../dto/update-plan-type-status.dto';

// Use the same guard and permission imports as your Music Genre controller.
// import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
// import { PermissionsGuard } from '../../auth/guards/permissions.guard';
// import { Permissions } from '../../auth/decorators/permissions.decorator';

@Controller('api/v1/admin/plan-types')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PlanTypesController {
  constructor(private readonly planTypesService: PlanTypesService) {}

  @Post()
  @Permissions('PLAN_TYPE_CREATE')
  async create(@Body() dto: CreatePlanTypeDto) {
    const data = await this.planTypesService.create(dto);

    return {
      success: true,
      message: 'Plan type created successfully',
      data,
    };
  }

  @Get()
  @Permissions('PLAN_TYPE_VIEW')
  async findAll() {
    const data = await this.planTypesService.findAll();

    return {
      success: true,
      message: 'Plan types fetched successfully',
      data,
    };
  }

  @Get('active')
  @Permissions('PLAN_TYPE_VIEW')
  async findActive() {
    const data = await this.planTypesService.findActive();

    return {
      success: true,
      message: 'Active plan types fetched successfully',
      data,
    };
  }

  @Get(':id')
  @Permissions('PLAN_TYPE_VIEW')
  async findOne(@Param('id') id: string) {
    const data = await this.planTypesService.findOne(id);

    return {
      success: true,
      message: 'Plan type fetched successfully',
      data,
    };
  }

  @Patch(':id')
  @Permissions('PLAN_TYPE_UPDATE')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdatePlanTypeDto,
  ) {
    const data = await this.planTypesService.update(id, dto);

    return {
      success: true,
      message: 'Plan type updated successfully',
      data,
    };
  }

  @Patch(':id/status')
  @Permissions('PLAN_TYPE_UPDATE')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePlanTypeStatusDto,
  ) {
    const data = await this.planTypesService.updateStatus(id, dto.status);

    return {
      success: true,
      message: 'Plan type status updated successfully',
      data,
    };
  }

  @Delete(':id')
  @Permissions('PLAN_TYPE_DELETE')
  async remove(@Param('id') id: string) {
    const data = await this.planTypesService.remove(id);

    return {
      success: true,
      ...data,
    };
  }
}
