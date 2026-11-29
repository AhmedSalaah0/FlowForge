using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FlowForge.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddLastRemindedScheduleAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "LastRemindedScheduleAt",
                table: "ProjectTasks",
                type: "datetime2",
                nullable: true);

            migrationBuilder.Sql(
                "UPDATE [ProjectTasks] SET [LastRemindedScheduleAt] = [ScheduleDateTime] WHERE [ScheduleDateTime] IS NOT NULL AND [ScheduleDateTime] <= SYSUTCDATETIME() AND ([IsRecurring] = 0 OR [RecurringInterval] <= 0);");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LastRemindedScheduleAt",
                table: "ProjectTasks");
        }
    }
}
