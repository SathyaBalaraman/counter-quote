using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CounterQuote.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCounterShapes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "LeftReturnInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "RightReturnInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Shape",
                table: "Jobs",
                type: "TEXT",
                nullable: false,
                defaultValue: "Rectangle");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LeftReturnInches",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "RightReturnInches",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "Shape",
                table: "Jobs");
        }
    }
}
