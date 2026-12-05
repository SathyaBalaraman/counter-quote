using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CounterQuote.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSinkCutout : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<double>(
                name: "SinkDepthInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "SinkOffsetInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SinkType",
                table: "Jobs",
                type: "TEXT",
                nullable: false,
                defaultValue: "None");

            migrationBuilder.AddColumn<double>(
                name: "SinkWidthInches",
                table: "Jobs",
                type: "REAL",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SinkDepthInches",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "SinkOffsetInches",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "SinkType",
                table: "Jobs");

            migrationBuilder.DropColumn(
                name: "SinkWidthInches",
                table: "Jobs");
        }
    }
}
