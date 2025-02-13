import { Workflow } from "../model/workflow";

export class SearchBlock implements Workflow {
  async evaluate() {
    console.log("Search block evaluated");
  }
}
