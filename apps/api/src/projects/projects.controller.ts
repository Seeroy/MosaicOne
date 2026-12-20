import { Audit, Endpoint } from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import {
  CreateProjectBodySchema,
  ProjectDetailSchema,
  ProjectFilesBodySchema,
  ProjectListSchema,
  ProjectViewSchema,
  UpdateProjectBodySchema,
} from "./projects.schemas.ts";
import { ProjectsService } from "./projects.service.ts";
import { idParam } from "../http/params.ts";

const label = (action: string): MethodDecorator =>
  Audit({ action: `project.${action}`, category: "projects", resourceType: "project" });

// a project is a way into the chats, so a token needs the rights of chats for it
@TokenSection("chats")
@Controller("projects")
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @Endpoint({
    operationId: "listProjects",
    summary: "Projects of chats, pinned first",
    response: ProjectListSchema,
  })
  async list(): Promise<z.output<typeof ProjectListSchema>> {
    return { projects: await this.projects.list() };
  }

  @label("create")
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Endpoint({
    operationId: "createProject",
    summary: "Start a project",
    status: HttpStatus.CREATED,
    response: ProjectViewSchema,
  })
  create(
    @Body({ schema: CreateProjectBodySchema }) body: z.output<typeof CreateProjectBodySchema>,
  ): Promise<z.output<typeof ProjectViewSchema>> {
    return this.projects.create(body);
  }

  @Get(":id")
  @Endpoint({
    operationId: "getProject",
    summary: "A project with its files, chats and memory file",
    response: ProjectDetailSchema,
  })
  detail(
    @Param("id", { schema: idParam }) projectId: string,
  ): Promise<z.output<typeof ProjectDetailSchema>> {
    return this.projects.detail(projectId);
  }

  @label("update")
  @Patch(":id")
  @Endpoint({
    operationId: "updateProject",
    summary: "Rename or pin a project, change its instruction, tag, mode or model",
    response: ProjectViewSchema,
  })
  update(
    @Param("id", { schema: idParam }) projectId: string,
    @Body({ schema: UpdateProjectBodySchema }) body: z.output<typeof UpdateProjectBodySchema>,
  ): Promise<z.output<typeof ProjectViewSchema>> {
    return this.projects.update(projectId, body);
  }

  @label("delete")
  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteProject",
    summary: "Delete a project; its chats, artifacts and memory file stay",
    status: HttpStatus.NO_CONTENT,
  })
  remove(@Param("id", { schema: idParam }) projectId: string): Promise<void> {
    return this.projects.remove(projectId);
  }

  @label("restore")
  @Post(":id/restore")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "restoreProject",
    summary: "Bring a deleted project back with its chats",
    status: HttpStatus.OK,
    response: ProjectViewSchema,
  })
  restore(
    @Param("id", { schema: idParam }) projectId: string,
  ): Promise<z.output<typeof ProjectViewSchema>> {
    return this.projects.restore(projectId);
  }

  @label("topic.add")
  @Post(":id/topic")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "openProjectTopic",
    summary: "Create a topic for the project in the private chat with the Telegram bot",
    status: HttpStatus.OK,
    response: ProjectViewSchema,
  })
  openTopic(
    @Param("id", { schema: idParam }) projectId: string,
  ): Promise<z.output<typeof ProjectViewSchema>> {
    return this.projects.openTopic(projectId);
  }

  @label("topic.remove")
  @Delete(":id/topic")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "unlinkProjectTopic",
    summary: "Unlink the Telegram topic from the project; the topic itself stays",
    status: HttpStatus.NO_CONTENT,
  })
  unlinkTopic(@Param("id", { schema: idParam }) projectId: string): Promise<void> {
    return this.projects.unlinkTopic(projectId);
  }

  @label("file.add")
  @Post(":id/files")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "addProjectFiles",
    summary: "Attach artifacts to the knowledge base of a project",
    status: HttpStatus.OK,
    response: ProjectViewSchema,
  })
  addFiles(
    @Param("id", { schema: idParam }) projectId: string,
    @Body({ schema: ProjectFilesBodySchema }) body: z.output<typeof ProjectFilesBodySchema>,
  ): Promise<z.output<typeof ProjectViewSchema>> {
    return this.projects.addFiles(projectId, body.artifactIds);
  }

  @label("file.remove")
  @Delete(":id/files/:artifactId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "removeProjectFile",
    summary: "Detach an artifact from a project; it stays in the library",
    status: HttpStatus.NO_CONTENT,
  })
  removeFile(
    @Param("id", { schema: idParam }) projectId: string,
    @Param("artifactId", { schema: idParam }) artifactId: string,
  ): Promise<void> {
    return this.projects.removeFile(projectId, artifactId);
  }
}
