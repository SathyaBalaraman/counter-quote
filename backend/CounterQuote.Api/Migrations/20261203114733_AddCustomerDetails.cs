using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CounterQuote.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCustomerDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "InstallationArea",
                table: "Jobs",
                type: "TEXT",
                nullable: false,
                defaultValue: "Kitchen");

            migrationBuilder.AddColumn<string>(
                name: "JobNotes",
                table: "Jobs",
                type: "TEXT",
                maxLength: 1000,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "ProjectLocation",
                table: "Jobs",
                type: "TEXT",
                maxLength: 200,
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "InstallationArea",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "JobNotes",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "ProjectLocation",
                table: "Jobs");
        }
    }
}
