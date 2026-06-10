const path = require("path");
const CopyWebpackPlugin = require("copy-webpack-plugin");

module.exports = (_env, argv) => ({
  entry: {
    "pr-description/pr-description": "./src/pr-description/pr-description.tsx"
  },
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "[name].js",
    clean: true
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js"],
    alias: {
      "azure-devops-extension-sdk": path.resolve(
        "node_modules/azure-devops-extension-sdk"
      )
    }
  },
  devtool: argv.mode === "development" ? "inline-source-map" : false,
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: "ts-loader",
        exclude: /node_modules/
      },
      {
        test: /\.scss$/,
        use: ["style-loader", "css-loader", "sass-loader"]
      },
      {
        test: /\.css$/,
        use: ["style-loader", "css-loader"]
      }
    ]
  },
  plugins: [
    new CopyWebpackPlugin({
      patterns: [{ from: "src/pr-description/pr-description.html", to: "pr-description/pr-description.html" }]
    })
  ],
  devServer: {
    server: "https",
    port: 3000,
    static: {
      directory: path.join(__dirname, "dist")
    },
    headers: {
      "Access-Control-Allow-Origin": "*"
    }
  }
});
