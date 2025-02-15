import { Task } from "./task";

export class SearchTask implements Task {
  async evaluate() {
    console.log("Search block evaluated");
  }
}
