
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

import { CreateLanguageDto } from '../dto/create-language.dto';
import { UpdateLanguageDto } from '../dto/update-language.dto';
import { UpdateLanguageStatusDto } from '../dto/language-query.dto';
import { LanguagesService } from '../services/languages.service';

@Controller('api/v1/admin/languages')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LanguagesController {
    constructor(
        private readonly languagesService: LanguagesService,
    ) { }


    @Get()
    @Permissions('LANGUAGE_VIEW')
    async findAll() {
        const languages = await this.languagesService.findAll();

        return {
            success: true,
            message: 'Languages fetched successfully',
            data: languages,
        };
    }

    @Get(':id')
    @Permissions('LANGUAGE_VIEW')
    async findOne(@Param('id') id: string) {
        const language = await this.languagesService.findOne(id);

        return {
            success: true,
            message: 'Language fetched successfully',
            data: language,
        };
    }

    @Post()
    @Permissions('LANGUAGE_CREATE')
    async create(@Body() dto: CreateLanguageDto) {
        const language = await this.languagesService.create(dto);

        return {
            success: true,
            message: 'Language created successfully',
            data: language,
        };
    }

    @Patch(':id')
    @Permissions('LANGUAGE_UPDATE')
    async update(
        @Param('id') id: string,
        @Body() dto: UpdateLanguageDto,
    ) {
        const language = await this.languagesService.update(id, dto);

        return {
            success: true,
            message: 'Language updated successfully',
            data: language,
        };
    }

    @Patch(':id/status')
    @Permissions('LANGUAGE_STATUS_UPDATE')
    async updateStatus(
        @Param('id') id: string,
        @Body() dto: UpdateLanguageStatusDto,
    ) {
        const language = await this.languagesService.updateStatus(
            id,
            dto.status,
        );

        return {
            success: true,
            message: 'Language status updated successfully',
            data: language,
        };
    }

    @Delete(':id')
    @Permissions('LANGUAGE_DELETE')
    async remove(@Param('id') id: string) {
        const language = await this.languagesService.remove(id);

        return {
            success: true,
            message: 'Language deleted successfully',
            data: language,
        };
    }

}
