using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CounterQuote.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddRectangleDesign : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "DepthInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "LengthInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Quality",
                table: "Jobs",
                type: "TEXT",
                nullable: false,
                defaultValue: "Budget");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DepthInches",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "LengthInches",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "Quality",
                table: "Jobs");
        }
    }
}
