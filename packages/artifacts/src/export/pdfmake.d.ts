// @types/pdfmake pulls the DOM library into every program that reads this package, so the used part is typed here
declare module "pdfmake" {
  export type Alignment = "left" | "center" | "right";
  export type Margins = [number, number, number, number];

  export interface Style {
    bold?: boolean;
    italics?: boolean;
    font?: string;
    fontSize?: number;
    lineHeight?: number;
    color?: string;
    background?: string;
    alignment?: Alignment;
    decoration?: "underline" | "lineThrough";
    link?: string;
    margin?: Margins;
    preserveLeadingSpaces?: boolean;
  }

  export interface TableLayout {
    hLineWidth?: (index: number) => number;
    vLineWidth?: (index: number) => number;
    hLineColor?: () => string;
    vLineColor?: () => string;
    fillColor?: (row: number) => string | null;
    paddingLeft?: () => number;
    paddingRight?: () => number;
    paddingTop?: () => number;
    paddingBottom?: () => number;
  }

  export interface Line {
    type: "line";
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    lineWidth: number;
    lineColor: string;
  }

  export type Content =
    | string
    | Content[]
    | (Style &
        (
          | { text: Content; headlineLevel?: number }
          | { stack: Content[]; listType?: "none" }
          | { ul: Content[] }
          | { ol: Content[]; start?: number }
          | {
              table: { headerRows?: number; widths: string[]; body: Content[][] };
              layout?: TableLayout;
            }
          | { canvas: Line[] }
        ));

  export interface DocumentDefinition {
    info?: { title?: string; creator?: string };
    pageSize?: "A4";
    pageMargins?: Margins;
    defaultStyle?: Style;
    content: Content;
    footer?: (page: number, pages: number) => Content;
  }

  interface Fonts {
    normal: string;
    bold: string;
    italics: string;
    bolditalics: string;
  }

  const pdfmake: {
    setFonts(fonts: Record<string, Fonts>): void;
    setUrlAccessPolicy(allow: (url: string) => boolean): void;
    setLocalAccessPolicy(allow: (path: string) => boolean): void;
    createPdf(definition: DocumentDefinition): { getBuffer(): Promise<Uint8Array> };
  };
  export default pdfmake;
}
